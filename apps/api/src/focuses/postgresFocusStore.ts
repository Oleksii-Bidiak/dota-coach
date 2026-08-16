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

    async listAll(steamAccountId) {
      const rows = await db
        .select()
        .from(focusSelections)
        .where(eq(focusSelections.steamAccountId, steamAccountId))
        .orderBy(asc(focusSelections.chosenAt));
      return rows.map(toStored);
    },

    async choose(steamAccountId, focus, maxActive) {
      return db.transaction(async (tx) => {
        // FOR UPDATE, not just a read: two requests arriving together would
        // otherwise both see "none active", both skip the retire, and both
        // insert — leaving two active goals against a limit of one.
        const active = await tx
          .select()
          .from(focusSelections)
          .where(
            and(
              eq(focusSelections.steamAccountId, steamAccountId),
              isNull(focusSelections.clearedAt),
            ),
          )
          .orderBy(asc(focusSelections.chosenAt))
          .for("update");

        const over = Math.max(0, active.length + 1 - maxActive);
        const replaced = active.slice(0, over);
        for (const row of replaced) {
          await tx
            .update(focusSelections)
            .set({ clearedAt: new Date() })
            .where(eq(focusSelections.id, row.id));
        }

        const inserted = await tx
          .insert(focusSelections)
          .values({ steamAccountId, focus })
          .returning();

        return {
          active: [...active.slice(over), ...inserted].map(toStored),
          replaced: replaced.map(toStored),
        };
      });
    },
  };
}
