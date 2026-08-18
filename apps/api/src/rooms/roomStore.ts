import { randomBytes } from "node:crypto";

/**
 * Match-room persistence port (SPEC-0073). One room per (creator, match)
 * among LIVE rooms — the store enforces it (partial unique index in Postgres,
 * an explicit check in memory) and `create` throws on the race; the service
 * re-reads. Revoke is a stamp: a revoked room's token answers nothing, ever.
 */

export interface RoomRow {
  id: string;
  token: string;
  matchId: number;
  /** The creator's steam32. */
  steamAccountId: number;
  createdAt: Date;
  revokedAt: Date | null;
}

/** One personal report attached to a room — only ever by its owner's act. */
export interface RoomAttachment {
  roomId: string;
  steamAccountId: number;
  attachedAt: Date;
}

export interface RoomStore {
  /** The room behind a link. Revoked rooms answer undefined — they 404. */
  getLiveByToken(token: string): Promise<RoomRow | undefined>;
  /** The idempotency read: POST /api/rooms returns this room's token. */
  getLiveByCreatorAndMatch(
    steamAccountId: number,
    matchId: number,
  ): Promise<RoomRow | undefined>;
  /** Throws when a live (creator, match) room already exists — re-read then. */
  create(
    steamAccountId: number,
    matchId: number,
    token: string,
  ): Promise<RoomRow>;
  revoke(id: string): Promise<void>;
  /** Idempotent — attaching twice is one attachment. */
  attach(roomId: string, steamAccountId: number): Promise<void>;
  /** Idempotent — detaching what is not attached is a no-op. */
  detach(roomId: string, steamAccountId: number): Promise<void>;
  /** Oldest first, so the creator's report leads the tabs. */
  attachments(roomId: string): Promise<RoomAttachment[]>;
}

/** 256-bit base64url — the same mint as session tokens, and as unguessable. */
export function newRoomToken(): string {
  return randomBytes(32).toString("base64url");
}

/** In-memory adapter — dev without Postgres and integration tests. */
export function createMemoryRoomStore(
  now: () => Date = () => new Date(),
): RoomStore {
  const rooms: RoomRow[] = [];
  const attachments: RoomAttachment[] = [];
  let nextId = 1;

  const liveByCreatorAndMatch = (
    steamAccountId: number,
    matchId: number,
  ): RoomRow | undefined =>
    rooms.find(
      (room) =>
        room.steamAccountId === steamAccountId &&
        room.matchId === matchId &&
        room.revokedAt === null,
    );

  return {
    getLiveByToken: (token) =>
      Promise.resolve(
        rooms.find((room) => room.token === token && room.revokedAt === null),
      ),

    getLiveByCreatorAndMatch: (steamAccountId, matchId) =>
      Promise.resolve(liveByCreatorAndMatch(steamAccountId, matchId)),

    create: (steamAccountId, matchId, token) => {
      if (liveByCreatorAndMatch(steamAccountId, matchId) !== undefined) {
        return Promise.reject(
          new Error("live room already exists for this creator and match"),
        );
      }
      const room: RoomRow = {
        id: `room-${nextId++}`,
        token,
        matchId,
        steamAccountId,
        createdAt: now(),
        revokedAt: null,
      };
      rooms.push(room);
      return Promise.resolve(room);
    },

    revoke: (id) => {
      const room = rooms.find((row) => row.id === id);
      if (room !== undefined && room.revokedAt === null) room.revokedAt = now();
      return Promise.resolve();
    },

    attach: (roomId, steamAccountId) => {
      const existing = attachments.find(
        (row) => row.roomId === roomId && row.steamAccountId === steamAccountId,
      );
      if (existing === undefined) {
        attachments.push({ roomId, steamAccountId, attachedAt: now() });
      }
      return Promise.resolve();
    },

    detach: (roomId, steamAccountId) => {
      const index = attachments.findIndex(
        (row) => row.roomId === roomId && row.steamAccountId === steamAccountId,
      );
      if (index !== -1) attachments.splice(index, 1);
      return Promise.resolve();
    },

    attachments: (roomId) =>
      Promise.resolve(
        attachments
          .filter((row) => row.roomId === roomId)
          .sort((a, b) => a.attachedAt.getTime() - b.attachedAt.getTime()),
      ),
  };
}
