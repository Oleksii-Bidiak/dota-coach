import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Reads the FOUR committed generated artifacts and asserts the index is a
 * faithful summary rather than a parallel set of numbers (Task 3, 01.3-12,
 * D-05) — the durable form of "nothing dropped": after this plan ships, an
 * edit that loses a message anywhere in the chain fails here.
 *
 * Two ADAPTATIONS from this plan's own literal verify-script text, both
 * measured and documented rather than silently patched (this phase's own
 * established pattern — five prior instrument bugs, all in plan text, none
 * in shipped code):
 *
 * 1. **`idx.layers` is an ARRAY, not an object keyed by layer name.**
 *    Plan 10 (01.3-10) landed `InventoryIndex.layers: InventoryIndexRow[]`,
 *    each row carrying its own `layer` field — this plan's own text
 *    ("Planner assumption: Plans 10 and 11 were not on disk when this was
 *    written") explicitly licenses following the REAL shape over the
 *    guessed one. `layerByName` below does the lookup either format's
 *    verify-script prose implied.
 * 2. **The plan's literal verify regex `/[Gg]enerated/` does not match
 *    the all-caps "GENERATED" convention every `$comment` header in this
 *    repo actually uses** (censusjson.go, inventoryMerge.ts's own render
 *    functions) — the character class only makes the FIRST letter
 *    case-insensitive, so it matches "Generated"/"generated" but not
 *    "GENERATED". Asserted here with `/generated/i` instead; the artifact
 *    itself is NOT rewritten to a weaker convention to satisfy a broken
 *    check.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "../../../..");
const generatedDir = join(repoRoot, "docs/generated");

interface IndexRow {
  layer: string;
  file: string;
  [key: string]: unknown;
}

interface InventoryIndex {
  $comment?: string[];
  comment?: string[];
  generatedOn: string;
  mantaVersion?: string;
  layers: IndexRow[];
}

function loadJSON<T>(name: string): T {
  return JSON.parse(readFileSync(join(generatedDir, name), "utf8")) as T;
}

function layerByName(index: InventoryIndex, name: string): IndexRow {
  const row = index.layers.find((entry) => entry.layer === name);
  if (row === undefined) {
    throw new Error(`the index has no ${name} layer row`);
  }
  return row;
}

describe("replay-inventory-index.json — a faithful summary, not a parallel set of numbers", () => {
  it("carries all three layer blocks, each naming a file that exists on disk", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    expect(Array.isArray(index.layers)).toBe(true);
    for (const name of ["combatLog", "entities", "messages"]) {
      const row = layerByName(index, name);
      expect(typeof row.file).toBe("string");
      expect(() => readFileSync(join(repoRoot, row.file))).not.toThrow();
    }
  });

  it("announces itself as generated and names the manta version its declared columns came from", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    const comment = JSON.stringify(index.$comment ?? index.comment ?? "");
    expect(comment.toLowerCase()).toContain("generated");
    const named =
      index.mantaVersion !== undefined ||
      /v1\.5\.0/.test(JSON.stringify(index));
    expect(named).toBe(true);
  });

  it("the messages block's counts equal a fresh count over replay-inventory-messages.json", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    const messages = loadJSON<{
      messages: Record<
        string,
        { family: string; domain: boolean; declared: Record<string, unknown> }
      >;
      gameEvents: {
        declared: { events: Record<string, unknown> };
        observed: Record<string, unknown>;
        read: string[];
      };
    }>("replay-inventory-messages.json");

    const row = layerByName(index, "messages");
    const rows = Object.values(messages.messages);
    const byFamily: Record<string, number> = {};
    let domain = 0;
    let engine = 0;
    for (const entry of rows) {
      byFamily[entry.family] = (byFamily[entry.family] ?? 0) + 1;
      if (entry.domain) domain += 1;
      else engine += 1;
    }
    const byFamilySum = Object.values(byFamily).reduce((a, b) => a + b, 0);

    expect(row.declaredCallbacks).toBe(rows.length);
    expect(byFamilySum).toBe(rows.length);
    expect((row.domain as number) + (row.engine as number)).toBe(rows.length);
    expect(row.domain).toBe(domain);
    expect(row.engine).toBe(engine);
    expect(row.byFamily).toEqual(byFamily);

    const gameEvents = row.gameEvents as {
      declared: number;
      observed: number;
      read: number;
    };
    expect(gameEvents.declared).toBe(
      Object.keys(messages.gameEvents.declared.events).length,
    );
    expect(gameEvents.observed).toBe(
      Object.keys(messages.gameEvents.observed).length,
    );
    expect(gameEvents.read).toBe(messages.gameEvents.read.length);
  });

  it("the combat-log block's counts equal a fresh count over replay-inventory-combatlog.json", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    const combatLog = loadJSON<{
      types: Record<
        string,
        { declared: boolean; observed: unknown; read: boolean }
      >;
      fields: Record<
        string,
        { declared: boolean; observed: unknown; read: boolean }
      >;
    }>("replay-inventory-combatlog.json");

    const row = layerByName(index, "combatLog");
    const types = Object.values(combatLog.types);
    const fields = Object.values(combatLog.fields);

    expect(row.declaredTypes).toBe(types.filter((t) => t.declared).length);
    expect(row.observedTypes).toBe(
      types.filter((t) => t.observed !== null).length,
    );
    expect(row.readTypes).toBe(types.filter((t) => t.read).length);
    expect(row.declaredFields).toBe(fields.filter((f) => f.declared).length);
    expect(row.observedFields).toBe(
      fields.filter((f) => f.observed !== null).length,
    );
    expect(row.readFields).toBe(fields.filter((f) => f.read).length);
  });

  it("the entities block's declared column is the D-03 sentence, verbatim", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    const row = layerByName(index, "entities");
    expect(typeof row.declared).toBe("string");
    expect(row.declared).toBe(
      "unavailable — manta does not export the serializer",
    );
  });

  it("the entities block carries Plan 11's side-by-side key-union counts", () => {
    const index = loadJSON<InventoryIndex>("replay-inventory-index.json");
    const row = layerByName(index, "entities");
    const keyUnion = row.keyUnion as {
      sampled: number | null;
      adaptive: number | null;
      exhaustive: number | null;
    };
    expect(keyUnion).toBeDefined();
    expect(typeof row.distinctPropertyNames).toBe("number");
  });
});
