import {
  composeRoomTeamLayer,
  type Locale,
  type Report,
  type RoomTeamLayer,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { ReportStore } from "../reports/reportStore";
import { newRoomToken, type RoomRow, type RoomStore } from "../rooms/roomStore";
import { renderStoredReportOutward } from "./reportService";

/**
 * The match room (SPEC-0073). Every function here reads persisted data only —
 * the match cache, the report rows, the room tables. NOTHING triggers a
 * vendor call: a guest or joiner path that fetched would spend quota on
 * behalf of someone who never signed in, which is why the deps type cannot
 * even name a client.
 */
export interface RoomServiceDeps {
  rooms: RoomStore;
  reports: Pick<ReportStore, "getLatestForMatch">;
  cache: Pick<VendorCache, "getMatch">;
}

/**
 * Reads the ten players of a cached match, or undefined when the match is not
 * in the cache. Cache-only on purpose: a creator necessarily cached the match
 * when their report was generated, so a miss means «no report path ever ran
 * here», never «go fetch».
 */
async function cachedParticipants(
  deps: RoomServiceDeps,
  matchId: number,
): Promise<ReturnType<typeof mapStratzMatch> | undefined> {
  const raw = await deps.cache.getMatch(matchId);
  if (raw === undefined) return undefined;
  return mapStratzMatch(raw);
}

export type CreateRoomResult =
  | { kind: "created" | "existing"; token: string }
  | { kind: "no-match" }
  | { kind: "not-participant" }
  | { kind: "no-report" };

/**
 * Creates (or returns) the one live room per (creator, match). Creating
 * attaches the creator's report — the T2 opt-in IS the act of creating.
 */
export async function createRoom(
  deps: RoomServiceDeps,
  steamAccountId: number,
  matchId: number,
): Promise<CreateRoomResult> {
  const match = await cachedParticipants(deps, matchId);
  if (match === undefined) return { kind: "no-match" };
  const participant = match.players.some(
    (player) => player.steamAccountId === steamAccountId,
  );
  if (!participant) return { kind: "not-participant" };
  const report = await deps.reports.getLatestForMatch(steamAccountId, matchId);
  if (report === undefined) return { kind: "no-report" };

  const existing = await deps.rooms.getLiveByCreatorAndMatch(
    steamAccountId,
    matchId,
  );
  if (existing !== undefined)
    return { kind: "existing", token: existing.token };

  let room: RoomRow;
  try {
    room = await deps.rooms.create(steamAccountId, matchId, newRoomToken());
  } catch (error) {
    // The live-unique race: an identical POST won the insert. Converge on it.
    const winner = await deps.rooms.getLiveByCreatorAndMatch(
      steamAccountId,
      matchId,
    );
    if (winner === undefined) throw error;
    return { kind: "existing", token: winner.token };
  }
  await deps.rooms.attach(room.id, steamAccountId);
  return { kind: "created", token: room.token };
}

export type AttachResult =
  | { kind: "attached"; matchId: number }
  | { kind: "no-room" }
  | { kind: "no-match" }
  | { kind: "not-participant" }
  | { kind: "no-report" };

/** A teammate attaches THEIR OWN report to the room behind the link. */
export async function attachOwnReport(
  deps: RoomServiceDeps,
  token: string,
  steamAccountId: number,
): Promise<AttachResult> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return { kind: "no-room" };
  const match = await cachedParticipants(deps, room.matchId);
  if (match === undefined) return { kind: "no-match" };
  const participant = match.players.some(
    (player) => player.steamAccountId === steamAccountId,
  );
  if (!participant) return { kind: "not-participant" };
  const report = await deps.reports.getLatestForMatch(
    steamAccountId,
    room.matchId,
  );
  if (report === undefined) return { kind: "no-report" };
  await deps.rooms.attach(room.id, steamAccountId);
  return { kind: "attached", matchId: room.matchId };
}

/** Detaching is the owner's act alone and needs no other precondition. */
export async function detachOwnReport(
  deps: RoomServiceDeps,
  token: string,
  steamAccountId: number,
): Promise<"detached" | "no-room"> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return "no-room";
  await deps.rooms.detach(room.id, steamAccountId);
  return "detached";
}

/** Only the creator revokes; the token 404s from that moment. */
export async function revokeRoom(
  deps: RoomServiceDeps,
  token: string,
  steamAccountId: number,
): Promise<"revoked" | "no-room" | "not-creator"> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return "no-room";
  if (room.steamAccountId !== steamAccountId) return "not-creator";
  await deps.rooms.revoke(room.id);
  return "revoked";
}

/** One attached player as the guest view lists them: account + hero for the tab. */
export interface RoomAttachedEntry {
  steamAccountId: number;
  heroId?: number;
}

export interface RoomView {
  matchId: number;
  /** Absent when the cached match row is gone — honest absence, never a fetch. */
  teamLayer?: RoomTeamLayer;
  /** Attach order — the creator's report leads. Detached reports are ABSENT. */
  attached: RoomAttachedEntry[];
}

/** The guest payload. Undefined = unknown or revoked token → 404. */
export async function guestRoomView(
  deps: RoomServiceDeps,
  token: string,
): Promise<RoomView | undefined> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return undefined;
  const match = await cachedParticipants(deps, room.matchId);
  const attachments = await deps.rooms.attachments(room.id);
  return {
    matchId: room.matchId,
    ...(match === undefined ? {} : { teamLayer: composeRoomTeamLayer(match) }),
    attached: attachments.map((attachment) => {
      const heroId = match?.players.find(
        (player) => player.steamAccountId === attachment.steamAccountId,
      )?.heroId;
      return {
        steamAccountId: attachment.steamAccountId,
        ...(heroId === undefined ? {} : { heroId }),
      };
    }),
  };
}

/**
 * The room the token names, for doors that serve match-wide data (damage,
 * SPEC-0046 supersession). Undefined = 404.
 */
export async function roomByToken(
  deps: RoomServiceDeps,
  token: string,
): Promise<RoomRow | undefined> {
  return deps.rooms.getLiveByToken(token);
}

/**
 * An attached player's report, rendered in the requested locale. Undefined in
 * every absent case — unknown token, a player who never attached (or
 * detached), a report row erased since — because SPEC-0073 wants unattached
 * reports ABSENT, not distinguished.
 */
export async function guestAttachedReport(
  deps: RoomServiceDeps,
  token: string,
  steamAccountId: number,
  locale: Locale,
): Promise<Report | undefined> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return undefined;
  const attachments = await deps.rooms.attachments(room.id);
  const attached = attachments.some(
    (attachment) => attachment.steamAccountId === steamAccountId,
  );
  if (!attached) return undefined;
  const stored = await deps.reports.getLatestForMatch(
    steamAccountId,
    room.matchId,
  );
  if (stored === undefined) return undefined;
  return renderStoredReportOutward(stored.report, locale);
}

/**
 * Is this account's layer attached to the room? The reconstruction door asks
 * before serving an attached player's episodes (their opt-in covers the
 * report AND its episodes — one act, one scope).
 */
export async function attachedToRoom(
  deps: RoomServiceDeps,
  token: string,
  steamAccountId: number,
): Promise<{ room: RoomRow; attached: boolean } | undefined> {
  const room = await deps.rooms.getLiveByToken(token);
  if (room === undefined) return undefined;
  const attachments = await deps.rooms.attachments(room.id);
  return {
    room,
    attached: attachments.some(
      (attachment) => attachment.steamAccountId === steamAccountId,
    ),
  };
}
