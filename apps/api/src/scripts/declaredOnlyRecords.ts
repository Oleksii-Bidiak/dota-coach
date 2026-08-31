import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * ```
 * pnpm replay:declared-only
 * ```
 *
 * `01.7-07` Task 3 Part C — CONTEXT explicitly sanctions a CHEAP GENERATED
 * record for every combat-log FIELD and TYPE the inventory marks
 * `declared: true, observed: null`: a name declared in the proto/enum but
 * never once seen across the whole banked corpus. The record asserts NO
 * MEANING (ADR-0025: nothing in the existence layer carries one) — it
 * states existence, the population it was checked against, and nothing
 * else. Generated here rather than hand-typed, so 39 near-identical records
 * are never individually authored by a human at ~4,000x scale (SPEC-0090
 * §A's own reasoning for why `replayDescribe.ts` itself authors nothing).
 *
 * Every number below is READ from the current inventory at run time —
 * never hardcoded — so a name that later gets observed simply stops
 * matching this script's own selection filter and is regenerated as
 * something else the next time a human authors it by hand.
 *
 * 0 vendor calls. Reads `docs/generated/replay-inventory-combatlog.json`
 * and `docs/generated/replay-field-descriptions.json`; WRITES the
 * descriptions artifact (the one sanctioned exception to
 * `replayDescribe.ts`'s own "authors nothing" rule — see the module doc
 * comment above for why a template asserting existence-only is not the
 * guess that rule exists to prevent).
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(HERE, "../../../..");

const inventoryPath = join(
  REPO_ROOT,
  "docs/generated/replay-inventory-combatlog.json",
);
const descriptionsPath = join(
  REPO_ROOT,
  "docs/generated/replay-field-descriptions.json",
);

interface CombatLogFieldRow {
  declared: boolean;
  observed: unknown | null;
}
interface CombatLogInventory {
  fields: Record<string, CombatLogFieldRow>;
  types: Record<string, CombatLogFieldRow>;
  observed: { replays: string[] };
}

const inventory = JSON.parse(
  readFileSync(inventoryPath, "utf8"),
) as CombatLogInventory;
const descriptions = JSON.parse(readFileSync(descriptionsPath, "utf8")) as {
  fields: Record<string, unknown>;
};

const population = inventory.observed.replays.length;

const NEVER_OBSERVED_ROUTES_NOTE =
  "A name nobody has seen cannot be routed — declared-only existence carries no claim about who or what it would describe (D-11).";

function fieldRecord(name: string): Record<string, unknown> {
  return {
    layer: "combatLog",
    observedOn: 0,
    description:
      `Declared in the combat-log wire format; never observed by this ` +
      `repo's census — 0 of ${population} replays in the current corpus ` +
      `carry a \`${name}\` reading. No content can be described because ` +
      `none has ever been seen.`,
    provenance: "undecidable",
    evidence: {
      refereeAttempted: "existence census",
      rung: 1,
      number: `0/${population} replays`,
      recordedIn: "docs/generated/replay-inventory-combatlog.json",
    },
    family: "declaredOnly",
    routes: [],
    tier: null,
    subject: "neutral",
    subjectNote: NEVER_OBSERVED_ROUTES_NOTE,
  };
}

function typeRecord(name: string): Record<string, unknown> {
  return {
    layer: "combatLog",
    observedOn: 0,
    description:
      `Declared in the \`DOTA_COMBATLOG_TYPES\` enum as \`${name}\`; never ` +
      `observed by this repo's census — 0 of ${population} replays in the ` +
      `current corpus carry an entry of this kind. No content can be ` +
      `described because this event kind has never fired.`,
    provenance: "undecidable",
    evidence: {
      refereeAttempted: "existence census",
      rung: 1,
      number: `0/${population} replays`,
      recordedIn: "docs/generated/replay-inventory-combatlog.json",
    },
    family: "declaredOnly",
    routes: [],
    tier: null,
    subject: "neutral",
    subjectNote: NEVER_OBSERVED_ROUTES_NOTE,
  };
}

let fieldCount = 0;
for (const [name, row] of Object.entries(inventory.fields)) {
  if (!(row.declared && row.observed === null)) continue;
  descriptions.fields[name] = fieldRecord(name);
  fieldCount += 1;
}

let typeCount = 0;
for (const [name, row] of Object.entries(inventory.types)) {
  if (!(row.declared && row.observed === null)) continue;
  descriptions.fields[`type:${name}`] = typeRecord(name);
  typeCount += 1;
}

writeFileSync(
  descriptionsPath,
  JSON.stringify(descriptions, null, 2) + "\n",
  "utf8",
);
console.log(
  `generated ${fieldCount} declared-only field record(s) and ${typeCount} ` +
    `declared-only type record(s) — ${fieldCount + typeCount} total, all ` +
    `provenance: "undecidable", routes: [], existence census only.`,
);
