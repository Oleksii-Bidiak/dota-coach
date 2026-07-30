import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
  type MechanicFacts,
  type MechanicSnapshot,
  readMechanicField,
  knownFields,
} from "@dotacoach/core";
import { createValveDatafeedClient } from "@dotacoach/dota-client";

/**
 * `pnpm mechanics:snapshot` — take (and diff) the picture of Dota's mechanics
 * that our authored content rests on (SPEC-0020 §B).
 *
 * The snapshot is committed to the repo, so its history is git's and a diff
 * costs nothing. What this script adds on top of `git diff` is attribution: it
 * prints WHICH ability moved and on which field, which is the thing a content
 * author has to act on.
 *
 * **Zero budgeted vendor calls.** Valve's datafeed is not STRATZ and not
 * OpenDota: no key, no quota, not under `STRATZ_DAILY_CALL_BUDGET`. It is still
 * fetched sequentially — courtesy to a free endpoint is the same rule
 * regardless of who serves it.
 *
 * What this CANNOT see, and why step two exists: a mechanic that Valve deleted
 * stops changing, so its fields go quiet and the diff reads as stability. Deaths
 * of whole systems are announced only in the general section of the patch notes
 * (`pnpm mechanics:volatility`), never here.
 */

const SNAPSHOT_PATH = resolve(
  import.meta.dirname,
  "../../../../data/mechanics-snapshot.json",
);

const args = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    "heroes-only": { type: "boolean" },
    "dry-run": { type: "boolean" },
  },
});
const heroesOnly = args.values["heroes-only"] === true;
const dryRun = args.values["dry-run"] === true;

function readExisting(): MechanicSnapshot | undefined {
  try {
    return JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as MechanicSnapshot;
  } catch {
    return undefined;
  }
}

/** Every field whose value differs between two versions of the same entity. */
function changedFields(before: MechanicFacts, after: MechanicFacts): string[] {
  const fields = new Set([...knownFields(before), ...knownFields(after)]);
  return [...fields].filter(
    (field) =>
      readMechanicField(before, field) !== readMechanicField(after, field),
  );
}

function reportSection(
  label: string,
  before: Readonly<Record<number, MechanicFacts>>,
  after: Readonly<Record<number, MechanicFacts>>,
): number {
  let moved = 0;
  for (const [id, facts] of Object.entries(after)) {
    const previous = before[Number(id)];
    if (previous === undefined) {
      console.log(`  + ${label} ${id} ${facts.name} (new)`);
      moved += 1;
      continue;
    }
    const fields = changedFields(previous, facts);
    if (fields.length === 0) continue;
    moved += 1;
    console.log(`  ~ ${label} ${id} ${facts.name}: ${fields.join(", ")}`);
  }
  for (const [id, facts] of Object.entries(before)) {
    if (after[Number(id)] === undefined) {
      console.log(`  - ${label} ${id} ${facts.name} (gone)`);
      moved += 1;
    }
  }
  return moved;
}

const client = createValveDatafeedClient();

const patches = await client.fetchPatchList();
const newest = patches.at(-1);
if (newest === undefined) {
  console.error("patch list came back empty — refusing to stamp a snapshot");
  process.exit(1);
}

const heroIds = await client.fetchHeroIds();
console.log(
  `patch ${newest.number} · ${heroIds.length} heroes${heroesOnly ? " (items skipped)" : ""}`,
);

const abilities: Record<number, MechanicFacts> = {};
for (const heroId of heroIds) {
  for (const facts of await client.fetchHeroAbilities(heroId)) {
    abilities[facts.id] = facts;
  }
}
console.log(`  ${Object.keys(abilities).length} abilities`);

const items: Record<number, MechanicFacts> = {};
if (!heroesOnly) {
  const itemIds = await client.fetchItemIds();
  for (const itemId of itemIds) {
    const facts = await client.fetchItem(itemId);
    if (facts !== undefined) items[facts.id] = facts;
  }
  console.log(`  ${Object.keys(items).length} items`);
}

const snapshot: MechanicSnapshot = {
  patch: newest.number,
  takenAt: new Date(newest.timestamp * 1000).toISOString().slice(0, 10),
  abilities,
  items,
};

const existing = readExisting();
if (existing === undefined) {
  console.log("\nno previous snapshot — this run establishes the baseline");
} else {
  console.log(`\nagainst ${existing.patch} (taken ${existing.takenAt}):`);
  const moved =
    reportSection("ability", existing.abilities, abilities) +
    (heroesOnly ? 0 : reportSection("item", existing.items, items));
  console.log(moved === 0 ? "  nothing moved" : `  ${moved} entities moved`);
}

if (dryRun) {
  console.log("\n--dry-run: nothing written");
} else {
  mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
  writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`\nwrote ${SNAPSHOT_PATH}`);
}
console.log("0 budgeted vendor calls (Valve datafeed is not under quota)");
