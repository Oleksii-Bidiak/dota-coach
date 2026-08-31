import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  buildExistenceIndex,
  buildFieldRecords,
  selectFieldRecords,
  summarizeByLayer,
  summarizeBySubject,
  summarizeByTier,
  SUBJECT_TAGS,
  type CombatLogInventoryLike,
  type EntityInventoryLike,
  type FieldAnalysisEntry,
  type FieldRecord,
  type SubjectTag,
} from "../corpus/fieldAnalysisTable";

/**
 * ```
 * pnpm replay:fields [-- --subject <member>] [-- --tier <1|2|3|4>]
 *                     [-- --no-route] [-- --undecidable]
 *                     [-- --layer <combatLog|entities|messages>]
 *                     [-- --family <key>] [-- --json] [-- --root <dir>]
 * ```
 *
 * D-17 (`01.7-08` Task 2) — slices the SAME source
 * `apps/api/src/scripts/replayFieldTable.ts` renders into
 * `docs/generated/replay-field-analysis.md`. Imports
 * `buildFieldRecords`/`selectFieldRecords` from
 * `apps/api/src/corpus/fieldAnalysisTable.ts` rather than re-deriving a
 * filtered view — the doc and this CLI can never disagree about a count
 * (T-01.7-30). Flags combine with AND. With no flags, prints summary counts
 * only, plus a usage hint — never dumps every row by accident (T-01.7-31).
 * **0 vendor calls**, a read-only reading tool: exits 0 always, even on an
 * empty match set (this is a reading tool, not a gate).
 */

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    subject: { type: "string" },
    tier: { type: "string" },
    "no-route": { type: "boolean", default: false },
    undecidable: { type: "boolean", default: false },
    layer: { type: "string" },
    family: { type: "string" },
    json: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const jsonMode = values.json === true;

function log(message: string): void {
  if (!jsonMode) console.log(message);
}

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

log(`root ${repoRoot}`);

const DESCRIPTIONS_REL = "docs/generated/replay-field-descriptions.json";
const COMBATLOG_REL = "docs/generated/replay-inventory-combatlog.json";
const ENTITIES_REL = "docs/generated/replay-inventory-entities.json";

const descriptionsPath = join(repoRoot, DESCRIPTIONS_REL);
const combatLogPath = join(repoRoot, COMBATLOG_REL);
const entitiesPath = join(repoRoot, ENTITIES_REL);

for (const [rel, path] of [
  [DESCRIPTIONS_REL, descriptionsPath],
  [COMBATLOG_REL, combatLogPath],
  [ENTITIES_REL, entitiesPath],
] as const) {
  if (!existsSync(path)) {
    fail(`${rel} is missing (${path}) — run \`pnpm replay:describe\` first.`);
  }
}

interface DescriptionsArtifact {
  fields: Record<string, FieldAnalysisEntry>;
}

const descriptions = JSON.parse(
  readFileSync(descriptionsPath, "utf8"),
) as DescriptionsArtifact;
const combatLogInventory = JSON.parse(
  readFileSync(combatLogPath, "utf8"),
) as CombatLogInventoryLike;
const entityInventory = JSON.parse(
  readFileSync(entitiesPath, "utf8"),
) as EntityInventoryLike;

const existence = buildExistenceIndex({
  combatLog: combatLogInventory,
  entities: entityInventory,
});

let records: FieldRecord[];
try {
  records = buildFieldRecords({
    descriptionFields: descriptions.fields,
    existence,
  });
} catch (error) {
  fail((error as Error).message);
}

// ------------------------------------------------------------------ flags

function parseSubject(raw: string | undefined): SubjectTag | undefined {
  if (raw === undefined) return undefined;
  if (!(SUBJECT_TAGS as readonly string[]).includes(raw)) {
    fail(
      `"${raw}" is not a valid --subject — valid members: ${SUBJECT_TAGS.join(", ")}.`,
    );
  }
  return raw as SubjectTag;
}

function parseTier(raw: string | undefined): 1 | 2 | 3 | 4 | undefined {
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (![1, 2, 3, 4].includes(parsed)) {
    fail(`"${raw}" is not a valid --tier — valid values: 1, 2, 3, 4.`);
  }
  return parsed as 1 | 2 | 3 | 4;
}

const VALID_LAYERS = ["combatLog", "entities", "messages"] as const;
function parseLayer(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  if (!(VALID_LAYERS as readonly string[]).includes(raw)) {
    fail(
      `"${raw}" is not a valid --layer — valid values: ${VALID_LAYERS.join(", ")}.`,
    );
  }
  return raw;
}

const filter = {
  subject: parseSubject(values.subject),
  tier: parseTier(values.tier),
  noRoute: values["no-route"] === true ? true : undefined,
  undecidableOnly: values.undecidable === true ? true : undefined,
  layer: parseLayer(values.layer),
  family: values.family,
};

const anyFlag =
  filter.subject !== undefined ||
  filter.tier !== undefined ||
  filter.noRoute !== undefined ||
  filter.undecidableOnly !== undefined ||
  filter.layer !== undefined ||
  filter.family !== undefined;

// ---------------------------------------------------------------- output

if (!anyFlag && !jsonMode) {
  const total = records.length;
  console.log(`${total} names total.`);
  for (const row of summarizeByLayer(records)) {
    console.log(
      `  ${row.layer}: ${row.names} names, described ${row.described}/${row.names}, ` +
        `undecidable ${row.undecidable}/${row.names}, no-route ${row.noRouteWithReason}/${row.names}`,
    );
  }
  const subjectRow = summarizeBySubject(records)
    .map((row) => `${row.subject} ${row.count}/${row.total}`)
    .join(", ");
  console.log(`  by subject: ${subjectRow}`);
  const tierSummary = summarizeByTier(records);
  const tierRow = tierSummary.byTier
    .map((row) => `tier${row.tier} ${row.names}/${row.total}`)
    .join(", ");
  console.log(
    `  by tier: ${tierRow} (tier-4 named-rule ${tierSummary.tier4NamedRule}/${tierSummary.tier4Total})`,
  );
  console.log(
    "usage: pnpm replay:fields -- --subject <player|ally|enemy|pair|team|neutral> | " +
      "--tier <1|2|3|4> | --no-route | --undecidable | --layer <combatLog|entities|messages> | " +
      "--family <key> | --json",
  );
  process.exit(0);
}

const selected = selectFieldRecords(records, filter);

if (jsonMode) {
  console.log(JSON.stringify(selected));
  process.exit(0);
}

console.log(`${selected.length} of ${records.length} names match.`);
for (const record of selected) {
  const parts = [
    record.name,
    `layer=${record.layer}`,
    `family=${record.family}`,
    `provenance=${record.provenance ?? "(ungraded)"}`,
    `tier=${record.tier ?? "—"}`,
    `subject=${record.subject ?? "—"}`,
  ];
  console.log(`- ${parts.join(", ")}`);
  if (record.routes.length === 0 && record.subjectNote !== undefined) {
    console.log(`    subjectNote: ${record.subjectNote}`);
  }
  if (record.description !== undefined) {
    console.log(`    meaning: ${record.description}`);
  }
}
process.exit(0);
