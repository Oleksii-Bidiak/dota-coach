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
  buildExistenceIndex,
  renderFieldAnalysisMarkdown,
  type CombatLogInventoryLike,
  type EntityInventoryLike,
  type FieldAnalysisEntry,
} from "../corpus/fieldAnalysisTable";
import { parseCoverageLedgerJson } from "../corpus/inventoryMeaningAudit";

/**
 * ```
 * pnpm replay:field-table [-- --check] [-- --root <dir>]
 * ```
 *
 * D-17 (`01.7-08` Task 1) — writes `docs/generated/replay-field-analysis.md`,
 * the reading surface the founder's verdict sittings (D-18) read from. Pure
 * rendering logic lives in `apps/api/src/corpus/fieldAnalysisTable.ts`; this
 * script is the thin I/O shell — read the four inputs, call the renderer,
 * write atomically. **0 vendor calls.**
 *
 * **`--check`.** Renders and DIFFS against the file on disk WITHOUT
 * writing, exiting non-zero when they differ — so a stale table is caught by
 * a command rather than noticed by a human (T-01.7-28).
 *
 * **`--root <dir>`.** With no flag this resolves the repo root exactly as
 * `docsFieldAudit.ts`/`inventoryMeaningAudit.ts` already do, from
 * `import.meta.url`. The seam exists so this script's own write-path test
 * can point it at a throwaway fixture tree.
 */

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    check: { type: "boolean", default: false },
    root: { type: "string" },
  },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

console.log(`root ${repoRoot}`);

const DESCRIPTIONS_REL = "docs/generated/replay-field-descriptions.json";
const COMBATLOG_REL = "docs/generated/replay-inventory-combatlog.json";
const ENTITIES_REL = "docs/generated/replay-inventory-entities.json";
const LEDGER_REL = "docs/generated/field-coverage-ledger.json";
const OUTPUT_REL = "docs/generated/replay-field-analysis.md";

const descriptionsPath = join(repoRoot, DESCRIPTIONS_REL);
const combatLogPath = join(repoRoot, COMBATLOG_REL);
const entitiesPath = join(repoRoot, ENTITIES_REL);
const ledgerPath = join(repoRoot, LEDGER_REL);
const outputPath = join(repoRoot, OUTPUT_REL);

if (!existsSync(descriptionsPath)) {
  fail(
    `${DESCRIPTIONS_REL} is missing (${descriptionsPath}) — run \`pnpm replay:describe\` first.`,
  );
}
if (!existsSync(combatLogPath)) {
  fail(
    `${COMBATLOG_REL} is missing (${combatLogPath}) — run \`pnpm replay:reparse-local -- --census-only\` ` +
      "(or `pnpm replay:inventory` if the accumulated state already exists) first.",
  );
}
if (!existsSync(entitiesPath)) {
  fail(
    `${ENTITIES_REL} is missing (${entitiesPath}) — run \`pnpm replay:reparse-local -- --census-only\` ` +
      "(or `pnpm replay:inventory` if the accumulated state already exists) first.",
  );
}
if (!existsSync(ledgerPath)) {
  fail(
    `${LEDGER_REL} is missing (${ledgerPath}) — it is committed by 01.7-01 Task 1 ` +
      "and must exist before this table can be built.",
  );
}

interface DescriptionsArtifact {
  fields: Record<string, FieldAnalysisEntry>;
  excludedLayers?: Record<string, string>;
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

let coveredGroups;
try {
  coveredGroups = parseCoverageLedgerJson(readFileSync(ledgerPath, "utf8"));
} catch (error) {
  fail((error as Error).message);
}

const existence = buildExistenceIndex({
  combatLog: combatLogInventory,
  entities: entityInventory,
});

const generatedOn = new Date().toISOString().slice(0, 10);

let rendered: string;
try {
  rendered = renderFieldAnalysisMarkdown({
    meta: {
      generatedOn,
      regenerateCommand: "pnpm replay:field-table",
      sourcePaths: [DESCRIPTIONS_REL, COMBATLOG_REL, ENTITIES_REL, LEDGER_REL],
    },
    descriptionFields: descriptions.fields,
    existence,
    coveredGroups,
    excludedLayers: descriptions.excludedLayers,
  });
} catch (error) {
  fail((error as Error).message);
}

function assertNoNulByte(text: string): void {
  if (text.includes(String.fromCharCode(0))) {
    fail(
      `${outputPath} would contain a NUL byte — git would treat it as binary. Not written.`,
    );
  }
}

if (values.check === true) {
  if (!existsSync(outputPath)) {
    fail(
      `${OUTPUT_REL} does not exist yet — run \`pnpm replay:field-table\` first.`,
    );
  }
  const onDisk = readFileSync(outputPath, "utf8");
  // The header carries the run's own generation DATE, which legitimately
  // differs run to run without the DATA having moved — strip that one line
  // from both sides before diffing, so `--check` catches a stale TABLE, not
  // a stale CALENDAR DAY.
  const stripDate = (text: string): string =>
    text.replace(/^> Generated: .*$/m, "> Generated: <stripped-for-diff>");
  if (stripDate(onDisk) !== stripDate(rendered)) {
    fail(
      `${OUTPUT_REL} is stale — its content no longer matches what ` +
        "`pnpm replay:field-table` would generate. Re-run without --check to update it.",
    );
  }
  console.log(`${OUTPUT_REL} is up to date.`);
  process.exit(0);
}

assertNoNulByte(rendered);
mkdirSync(dirname(outputPath), { recursive: true });
const tmp = `${outputPath}.tmp-${process.pid}`;
writeFileSync(tmp, rendered, "utf8");
renameSync(tmp, outputPath);
console.log(`wrote ${OUTPUT_REL} (${rendered.length} bytes)`);
