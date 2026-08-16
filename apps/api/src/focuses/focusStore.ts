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
  /**
   * The whole selection history, oldest first — active AND retired. The
   * metrics table (SPEC-0071 §B) joins match starts against these intervals
   * to show which focus was the state at match time.
   */
  listAll(steamAccountId: number): Promise<StoredFocus[]>;
  /**
   * Retires whatever is over the limit and inserts the new goal — ONE
   * operation, because it has to be atomic.
   *
   * It was two calls (`clear` then `insert`) and that was wrong twice over: a
   * crash between them left the player with no active goal at all, and two
   * simultaneous requests could both read "none active", both skip the retire,
   * and both insert — two active goals against a limit of one, which is the
   * exact invariant the limit exists to hold.
   */
  choose(
    steamAccountId: number,
    focus: ChosenFocus,
    maxActive: number,
  ): Promise<{ active: StoredFocus[]; replaced: StoredFocus[] }>;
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

    listAll: (steamAccountId) =>
      Promise.resolve(
        rows
          .filter((row) => row.steamAccountId === steamAccountId)
          .sort((a, b) => a.chosenAt.getTime() - b.chosenAt.getTime()),
      ),

    // Atomic by construction here: nothing awaits inside, so no other request
    // can interleave. The Postgres adapter needs a real transaction for the
    // same guarantee.
    choose: (steamAccountId, focus, maxActive) => {
      const active = rows
        .filter(
          (row) =>
            row.steamAccountId === steamAccountId && row.clearedAt === null,
        )
        .sort((a, b) => a.chosenAt.getTime() - b.chosenAt.getTime());

      const replaced = active.slice(
        0,
        Math.max(0, active.length + 1 - maxActive),
      );
      for (const row of replaced) row.clearedAt = now();

      rows.push({
        id: `mem-${nextId++}`,
        steamAccountId,
        focus,
        chosenAt: now(),
        clearedAt: null,
      });
      return Promise.resolve({
        active: rows.filter(
          (row) =>
            row.steamAccountId === steamAccountId && row.clearedAt === null,
        ),
        replaced,
      });
    },
  };
}
