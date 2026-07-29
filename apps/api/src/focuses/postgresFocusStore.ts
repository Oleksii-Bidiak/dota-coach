import type { ChosenFocus } from "@dotacoach/core";
import { and, asc, eq, isNull } from "drizzle-orm";

import type { createDb } from "../db";
import { focusSelections } from "../db/schema";
import type { FocusStore, StoredFocus } from "./focusStore";

/** Postgres adapter for chosen focuses (SPEC-0017) — append-only, retired by stamp. */
export function createPostgresFocusStore(
  db: ReturnType<typeof createDb>,
): FocusStore {
  const toStored = (row: typeof focusSelections.$inferSelect): StoredFocus => ({
    id: row.id,
    steamAccountId: row.steamAccountId,
    // jsonb round-trips as `unknown`; the row was written from a ChosenFocus
    // and is served back verbatim — persistence must not reshape a goal the
    // player is being judged against.
    focus: row.focus as ChosenFocus,
    chosenAt: row.chosenAt,
    clearedAt: row.clearedAt,
  });

  return {
    async listActive(steamAccountId) {
      const rows = await db
        .select()
        .from(focusSelections)
        .where(
          and(
            eq(focusSelections.steamAccountId, steamAccountId),
            isNull(focusSelections.clearedAt),
          ),
        )
        .orderBy(asc(focusSelections.chosenAt));
      return rows.map(toStored);
    },

    async insert(steamAccountId, focus) {
      const rows = await db
        .insert(focusSelections)
        .values({ steamAccountId, focus })
        .returning();
      return toStored(rows[0]!);
    },

    async clear(id) {
      await db
        .update(focusSelections)
        .set({ clearedAt: new Date() })
        .where(
          and(eq(focusSelections.id, id), isNull(focusSelections.clearedAt)),
        );
    },
  };
}
