import type { ChosenFocus } from "@dotacoach/core";

/** One goal the player chose, exactly as it was served to them. */
export interface StoredFocus {
  id: string;
  steamAccountId: number;
  focus: ChosenFocus;
  chosenAt: Date;
  /** Null while active. Set when replaced — the row itself is kept. */
  clearedAt: Date | null;
}

/**
 * How many goals a player may hold at once (SPEC-0017).
 *
 * ONE named threshold, deliberately. The founder wants this to become
 * tier-dependent; keeping it here — over a table that already holds many rows
 * per account — is what makes turning tiers on a change to this number rather
 * than a migration and a screen rewrite. Nothing else in the codebase may
 * learn about plans.
 */
export const MAX_ACTIVE_FOCUSES = 1;

/**
 * Chosen-focus persistence port (SPEC-0017). Append-only for the same reason
 * `reports` is: a retired goal is history the progress block may still be
 * judging games against, so it is stamped `clearedAt`, never deleted.
 * Postgres adapter in production, in-memory for dev/tests.
 */
export interface FocusStore {
  /** This account's active goals, oldest first — the order replacement uses. */
  listActive(steamAccountId: number): Promise<StoredFocus[]>;
  insert(steamAccountId: number, focus: ChosenFocus): Promise<StoredFocus>;
  /** Retires a row by id. Returns nothing: a missing row is already retired. */
  clear(id: string): Promise<void>;
}

export function createMemoryFocusStore(
  now: () => Date = () => new Date(),
): FocusStore {
  const rows: StoredFocus[] = [];
  let nextId = 1;

  return {
    listActive: (steamAccountId) =>
      Promise.resolve(
        rows
          .filter(
            (row) =>
              row.steamAccountId === steamAccountId && row.clearedAt === null,
          )
          .sort((a, b) => a.chosenAt.getTime() - b.chosenAt.getTime()),
      ),

    insert: (steamAccountId, focus) => {
      const stored: StoredFocus = {
        id: `mem-${nextId++}`,
        steamAccountId,
        focus,
        chosenAt: now(),
        clearedAt: null,
      };
      rows.push(stored);
      return Promise.resolve(stored);
    },

    clear: (id) => {
      const row = rows.find((candidate) => candidate.id === id);
      if (row !== undefined && row.clearedAt === null) row.clearedAt = now();
      return Promise.resolve();
    },
  };
}
