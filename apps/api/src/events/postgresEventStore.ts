import type { createDb } from "../db";
import { events } from "../db/schema";
import type { EventStore } from "./eventStore";
import type { FunnelEventRow } from "./funnel";

/** Postgres adapter for the closed-beta event log (SPEC-0008). Append-only. */
export function createPostgresEventStore(
  db: ReturnType<typeof createDb>,
): EventStore {
  return {
    async record(event) {
      await db.insert(events).values({
        steamAccountId: event.steamAccountId,
        type: event.type,
        payload: event.payload,
      });
    },

    async all(): Promise<FunnelEventRow[]> {
      const rows = await db.select().from(events);
      return rows.map((row) => ({
        steamAccountId: row.steamAccountId,
        type: row.type,
        payload: row.payload as Record<string, unknown>,
        createdAt: row.createdAt,
      }));
    },
  };
}
