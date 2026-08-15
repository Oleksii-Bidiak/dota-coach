import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type { MechanicSnapshot } from "@dotacoach/core";

import { behaviorBitSet } from "./saveItemWindow";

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
    readFileSync(
      resolve(import.meta.dirname, "../../../../data/mechanics-snapshot.json"),
      "utf8",
    ),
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
