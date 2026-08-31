/**
 * SC3 (`01.7-RESEARCH.md` § AUDIT-03; `.planning/phases/01.7-replay-field-audit/01.7-07-PLAN.md`
 * Task 1). Pins the standing founder requirement — "prove the audit reads
 * the raw payload" is not a formality: **zod STRIPS unknown keys**, and
 * there is no `passthrough()`/`.strict()`/`catchall` anywhere on the replay
 * path (`apps/api/src/corpus/readDerivedPlayback.ts`), so a field that
 * exists in the `.dem` can vanish before any audit ever sees it, silently.
 *
 * This module is the AUDIT half's reach: it walks an arbitrary raw object
 * and returns every leaf key path it carries, declaring nothing and
 * therefore stripping nothing. It exists precisely because
 * `readDerivedPlayback.ts`'s mapped readers CANNOT be trusted for name
 * discovery — every schema there is a closed `z.object()` with no
 * passthrough, so an unknown key is invisible to a reader built from one.
 *
 * Pure module — no `node:` import, no filesystem, no clock. Data in, data
 * out, following the discipline of `docsFieldClaims.ts`/`entityFamilyCollapse.ts`
 * in this same directory.
 */

import { collapseToFamily } from "./entityFamilyCollapse";

export interface DiscoverLeafNamesOptions {
  /** Maximum recursion depth, as a corruption guard against a circular
   * reference in a hand-built test fixture — never hit on real replay JSON,
   * which has no cycles. */
  maxDepth?: number;
}

const DEFAULT_MAX_DEPTH = 64;

/**
 * Walks `payload` — an arbitrary, UNTYPED raw object (the same shape a
 * stored `match_replay_derived` row or a fresh manta parse produces) — and
 * returns every leaf key PATH it carries, dot-joined, with numeric array
 * index segments collapsed through `collapseToFamily` (the SAME collapse
 * rule D-02 already established for the entity layer, reused rather than
 * re-derived). A "leaf" is any value that is not itself a plain object or
 * array: a string, number, boolean, `null`, or `undefined` value terminates
 * the walk at that path.
 *
 * This function declares NOTHING about what a name means or whether it is
 * expected — it is a pure existence walk, the audit half's own analogue of
 * `docs/generated/replay-inventory-*.json`'s OBSERVED column. Its entire
 * job is to prove a name reaches a reader; interpreting it is a different
 * module's job.
 */
export function discoverLeafNames(
  payload: unknown,
  options: DiscoverLeafNamesOptions = {},
): string[] {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const leaves = new Set<string>();

  function walk(value: unknown, path: string[], depth: number): void {
    if (depth > maxDepth) {
      // A corruption guard, not a real-data path — real replay JSON has no
      // cycles, so hitting this means the walk itself is malformed rather
      // than the payload being unusually deep.
      throw new Error(
        `discoverLeafNames: max depth ${maxDepth} exceeded at ` +
          `${path.join(".") || "<root>"} — circular reference in payload?`,
      );
    }
    if (Array.isArray(value)) {
      if (value.length === 0 && path.length > 0) {
        // An empty array is itself a leaf, on the same terms as an empty
        // object below — the path that reached it exists even though
        // nothing is nested under it.
        leaves.add(collapseToFamily(path.join(".")));
        return;
      }
      for (const [index, item] of value.entries()) {
        walk(item, [...path, String(index)], depth + 1);
      }
      return;
    }
    if (value !== null && typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>);
      if (entries.length === 0 && path.length > 0) {
        // An empty object is itself a leaf — there is nothing further to
        // name under it, but the path that reached it still exists.
        leaves.add(collapseToFamily(path.join(".")));
        return;
      }
      for (const [key, child] of entries) {
        walk(child, [...path, key], depth + 1);
      }
      return;
    }
    if (path.length === 0) return; // the bare root is not itself a name
    leaves.add(collapseToFamily(path.join(".")));
  }

  walk(payload, [], 0);
  return [...leaves].sort();
}

/**
 * The explicit list of modules that constitute the AUDIT path — every
 * module allowed to discover a name FOR THE PURPOSE OF THE AUDIT, as
 * opposed to reading a value already known to matter. Membership means: this
 * module either walks a raw payload directly (`discoverLeafNames`, the
 * census/inventory generators) or reasons about names the census already
 * discovered (`entityFamilyCollapse`, `inventoryMeaningAudit`) — never a
 * module that reaches a field ONLY by parsing it through a schema that would
 * silently strip an unnamed key.
 *
 * `rawPayloadReach.test.ts`'s third `<behavior>` assertion reads every file
 * named here from disk and fails the moment one of them imports
 * `readDerivedPlayback` — the module whose whole job is the OPPOSITE
 * discipline (declare a shape, strip everything else).
 */
export const AUDIT_PATH_MODULES: readonly string[] = [
  "apps/api/src/corpus/rawPayloadReach.ts",
  "apps/api/src/corpus/entityFamilyCollapse.ts",
  "apps/api/src/corpus/inventoryMeaningAudit.ts",
  "apps/api/src/scripts/replayInventory.ts",
  "apps/api/src/scripts/replayDescribe.ts",
];
