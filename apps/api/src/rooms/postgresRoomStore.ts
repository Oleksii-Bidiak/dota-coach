import { and, asc, eq, isNull } from "drizzle-orm";

import type { createDb } from "../db";
import { roomReports, rooms } from "../db/schema";
import type { RoomAttachment, RoomRow, RoomStore } from "./roomStore";

/**
 * Postgres adapter for the room store (SPEC-0073). The live-uniqueness of
 * (creator, match) is the partial unique index `rooms_live_creator_match_idx`
 * — `create` lets its violation throw and the service re-reads, so a race
 * between two identical POSTs converges on one token.
 */
export function createPostgresRoomStore(
  db: ReturnType<typeof createDb>,
): RoomStore {
  const toRow = (row: typeof rooms.$inferSelect): RoomRow => ({
    id: row.id,
    token: row.token,
    matchId: row.matchId,
    steamAccountId: row.steamAccountId,
    createdAt: row.createdAt,
    revokedAt: row.revokedAt,
  });

  return {
    async getLiveByToken(token) {
      const rows = await db
        .select()
        .from(rooms)
        .where(and(eq(rooms.token, token), isNull(rooms.revokedAt)))
        .limit(1);
      return rows[0] === undefined ? undefined : toRow(rows[0]);
    },

    async getLiveByCreatorAndMatch(steamAccountId, matchId) {
      const rows = await db
        .select()
        .from(rooms)
        .where(
          and(
            eq(rooms.steamAccountId, steamAccountId),
            eq(rooms.matchId, matchId),
            isNull(rooms.revokedAt),
          ),
        )
        .limit(1);
      return rows[0] === undefined ? undefined : toRow(rows[0]);
    },

    async create(steamAccountId, matchId, token) {
      const rows = await db
        .insert(rooms)
        .values({ steamAccountId, matchId, token })
        .returning();
      return toRow(rows[0]!);
    },

    async revoke(id) {
      await db
        .update(rooms)
        .set({ revokedAt: new Date() })
        .where(and(eq(rooms.id, id), isNull(rooms.revokedAt)));
    },

    async attach(roomId, steamAccountId) {
      await db
        .insert(roomReports)
        .values({ roomId, steamAccountId })
        .onConflictDoNothing();
    },

    async detach(roomId, steamAccountId) {
      await db
        .delete(roomReports)
        .where(
          and(
            eq(roomReports.roomId, roomId),
            eq(roomReports.steamAccountId, steamAccountId),
          ),
        );
    },

    async attachments(roomId) {
      const rows = await db
        .select()
        .from(roomReports)
        .where(eq(roomReports.roomId, roomId))
        .orderBy(asc(roomReports.attachedAt));
      return rows.map((row): RoomAttachment => ({
        roomId: row.roomId,
        steamAccountId: row.steamAccountId,
        attachedAt: row.attachedAt,
      }));
    },
  };
}
