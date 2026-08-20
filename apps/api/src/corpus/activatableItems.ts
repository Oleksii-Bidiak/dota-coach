import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import type { MechanicSnapshot } from "@dotacoach/core";

import { behaviorBitSet } from "./saveItemWindow";

/**
 * Find a file in the committed `data/` directory by walking UP from this module.
 *
 * `import.meta.dirname` is `apps/api/src/corpus` in the source tree and
 * `apps/api/dist` in the bundle, so any fixed `../../../../` is correct in
 * exactly one of them. It was correct in source — which is why every test
 * passed while `node dist/server.js` crashed at module init, one line after the
 * module-resolution crash that hid it (both measured 2026-08-20). Walking up
 * asks the question actually being asked: where is the file?
 */
function resolveDataFile(name: string): string {
  let directory = import.meta.dirname;
  for (;;) {
    const candidate = resolve(directory, "data", name);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(directory);
    if (parent === directory) {
      throw new Error(
        `data/${name} not found in any directory above ${import.meta.dirname}`,
      );
    }
    directory = parent;
  }
}

/**
 * Valve keys the `behavior` bitmask calls activatable — SPEC-0066 §A's decode
 * (`bit 2 ∨ bit 3`, 96.3%, FP 0), read off the banked snapshot.
 *
 * ONE home (SPEC-0070 extracted it from the episodes probe): the report path
 * and every probe read the same set, so «activatable» can never mean two
 * things in two files. Loaded once at module init — the snapshot is a
 * committed file, not a request-path fetch.
 */
export function activatableItemsFromSnapshot(): ReadonlySet<string> {
  const snapshot = JSON.parse(
    readFileSync(resolveDataFile("mechanics-snapshot.json"), "utf8"),
  ) as MechanicSnapshot;
  const keys = new Set<string>();
  for (const facts of Object.values(snapshot.items)) {
    if (
      behaviorBitSet(facts.behavior, 2) ||
      behaviorBitSet(facts.behavior, 3)
    ) {
      keys.add(facts.name);
    }
  }
  return keys;
}

export const ACTIVATABLE_ITEMS: ReadonlySet<string> =
  activatableItemsFromSnapshot();
