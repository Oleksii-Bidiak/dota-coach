/**
 * SPEC-0022 §E — merging the v2 payload into a frozen case.
 *
 * `eval/cases/README.md` says **never delete or re-fetch** a frozen payload,
 * because comparability across eval runs depends on it. This spec does not
 * amend that rule; it follows the precedent the README set when playback was
 * captured — _"adding this file is not re-fetching, and the rule above is
 * untouched: nothing frozen was replaced."_
 *
 * So the v2 payload may only ADD. Every key that already exists must still
 * carry the identical value, and if one does not, the merge fails loudly
 * naming the path. A finished match is immutable, so a changed value is a
 * signal about the vendor — never something to overwrite quietly.
 *
 * Pure and synchronous on purpose: the decision that protects the golden set
 * should be testable without a network, and it is (`mergeFrozen.test.ts`).
 */

export class FrozenConflictError extends Error {
  constructor(
    readonly path: string,
    readonly frozen: unknown,
    readonly fetched: unknown,
  ) {
    super(
      `Frozen value changed at ${path}: ${JSON.stringify(frozen)} → ` +
        `${JSON.stringify(fetched)}. A finished match is immutable, so this is ` +
        `the vendor changing its mind, not something to overwrite.`,
    );
    this.name = "FrozenConflictError";
  }
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Returns `frozen` widened with everything `fetched` adds.
 *
 * - Objects: the union of keys. Shared keys recurse.
 * - Arrays: element-wise, and a LENGTH change is a conflict — a match that
 *   grew a death since it was frozen is not a match we should merge silently.
 * - Scalars: must be equal, or {@link FrozenConflictError}.
 *
 * A key present in `frozen` and absent from `fetched` is KEPT. That is not
 * symmetry for its own sake: three golden cases hold `playbackData` that
 * STRATZ no longer serves, and a merge that dropped what the vendor forgot
 * would destroy exactly the data the freeze exists to preserve.
 */
export function mergeFrozen(
  frozen: unknown,
  fetched: unknown,
  path = "$",
): unknown {
  if (fetched === undefined) return frozen;
  if (frozen === undefined) return fetched;

  if (isPlainObject(frozen) && isPlainObject(fetched)) {
    const merged: Record<string, unknown> = { ...frozen };
    for (const [key, value] of Object.entries(fetched)) {
      merged[key] = mergeFrozen(frozen[key], value, `${path}.${key}`);
    }
    return merged;
  }

  if (Array.isArray(frozen) && Array.isArray(fetched)) {
    if (frozen.length !== fetched.length) {
      throw new FrozenConflictError(
        `${path}.length`,
        frozen.length,
        fetched.length,
      );
    }
    return frozen.map((item, index) =>
      mergeFrozen(item, fetched[index], `${path}[${index}]`),
    );
  }

  // null is a value, not an absence: the vendor saying "no killer" is data.
  if (JSON.stringify(frozen) !== JSON.stringify(fetched)) {
    throw new FrozenConflictError(path, frozen, fetched);
  }
  return frozen;
}

/** Keys `fetched` adds anywhere, for a merge report that says what changed. */
export function addedPaths(
  frozen: unknown,
  fetched: unknown,
  path = "$",
): string[] {
  if (fetched === undefined) return [];
  if (frozen === undefined) return [path];

  if (isPlainObject(frozen) && isPlainObject(fetched)) {
    return Object.entries(fetched).flatMap(([key, value]) =>
      addedPaths(frozen[key], value, `${path}.${key}`),
    );
  }
  if (
    Array.isArray(frozen) &&
    Array.isArray(fetched) &&
    frozen.length === fetched.length
  ) {
    // Only the first element's shape is reported: ten thousand identical
    // "added positionX to every death event" lines help nobody.
    return frozen.length === 0
      ? []
      : addedPaths(frozen[0], fetched[0], `${path}[]`);
  }
  return [];
}
