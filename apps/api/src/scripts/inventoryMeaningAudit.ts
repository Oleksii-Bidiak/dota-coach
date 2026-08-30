import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  auditMeanings,
  formatMeaningReport,
  parseCoverageLedger,
  type CoveredGroup,
  type DescriptionEntry,
} from "../corpus/inventoryMeaningAudit";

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
 */

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { root: { type: "string" } },
});

const repoRoot =
  values.root !== undefined ? resolve(values.root) : join(here, "../../../..");

console.log(`root ${repoRoot}`);

const COMBATLOG_REL = "docs/generated/replay-inventory-combatlog.json";
const ENTITIES_REL = "docs/generated/replay-inventory-entities.json";
const MESSAGES_REL = "docs/generated/replay-inventory-messages.json";
const DESCRIPTIONS_REL = "docs/generated/replay-field-descriptions.json";
const LEDGER_REL = "docs/REPLAY-FIELD-BARS.md";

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

console.log(`read ${COMBATLOG_REL} (${combatLogPath})`);
console.log(`read ${ENTITIES_REL} (${entitiesPath})`);
console.log(`read ${MESSAGES_REL} (${messagesPath})`);
console.log(`read ${DESCRIPTIONS_REL} (${descriptionsPath})`);
console.log(`read ${LEDGER_REL} (${ledgerPath})`);

interface CombatLogInventory {
  fields: Record<string, unknown>;
  types: Record<string, unknown>;
}
const combatLogInventory = JSON.parse(
  readFileSync(combatLogPath, "utf8"),
) as CombatLogInventory;

interface EntityInventory {
  classes: Record<string, { propertyNames: string[] }>;
}
const entityInventory = JSON.parse(
  readFileSync(entitiesPath, "utf8"),
) as EntityInventory;

// Parsed for its presence and shape only — no covered group draws on the
// message layer's own name universe yet (D-22/D-23's message-layer work is
// a later plan in this phase). Read now so a missing/malformed messages
// artifact is caught here rather than silently ignored.
JSON.parse(readFileSync(messagesPath, "utf8"));

const inventoryNames = new Set<string>();
for (const name of Object.keys(combatLogInventory.fields)) {
  inventoryNames.add(name);
}
for (const name of Object.keys(combatLogInventory.types)) {
  inventoryNames.add(name);
}
for (const entityClass of Object.values(entityInventory.classes)) {
  for (const path of entityClass.propertyNames) {
    for (const segment of path.split(".")) {
      if (segment.startsWith("m_")) inventoryNames.add(segment);
    }
  }
}

interface DescriptionsArtifact {
  fields: Record<string, DescriptionEntry>;
}
const descriptions = JSON.parse(
  readFileSync(descriptionsPath, "utf8"),
) as DescriptionsArtifact;

let coveredGroups: CoveredGroup[];
try {
  coveredGroups = parseCoverageLedger(readFileSync(ledgerPath, "utf8"));
} catch (error) {
  fail((error as Error).message);
}

console.log(`covered groups: ${coveredGroups.length}`);

const report = auditMeanings({
  inventoryNames,
  descriptionFields: descriptions.fields,
  coveredGroups,
});

for (const line of formatMeaningReport(report)) console.log(line);

if (
  report.forwardViolations.length > 0 ||
  report.ratchetViolations.length > 0
) {
  process.exit(1);
}
process.exit(0);
