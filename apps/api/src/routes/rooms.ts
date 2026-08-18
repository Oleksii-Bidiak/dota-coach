import type {
  FastifyInstance,
  FastifyReply,
  preHandlerHookHandler,
} from "fastify";
import { z } from "zod";

import { recordEvent, type EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import { buildMatchDamage } from "../services/damageService";
import { buildReconstructionForMatch } from "../services/reconstructionService";
import type { ReportDeps } from "../services/reportService";
import {
  attachOwnReport,
  attachedToRoom,
  createRoom,
  detachOwnReport,
  guestAttachedReport,
  guestRoomView,
  revokeRoom,
  roomByToken,
  type RoomServiceDeps,
} from "../services/roomService";
import type { RoomStore } from "../rooms/roomStore";
import { parseOr400 } from "./validation";

const createBodySchema = z.object({
  matchId: z.number().int().positive(),
});

/** Our tokens are 43 chars of base64url; the bounds leave room, not meaning. */
const tokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/),
});

const tokenAccountSchema = tokenSchema.extend({
  steamAccountId: z.coerce.number().int().positive(),
});

const localeQuerySchema = z.object({
  locale: localeSchema.optional(),
});

const notFound = (reply: FastifyReply): FastifyReply => {
  void reply.status(404).send({
    error: { code: "NOT_FOUND", message: "No such room" },
  });
  return reply;
};

/**
 * The match room (SPEC-0073). Two kinds of doors:
 *
 * - Authed (bearer): create, attach/detach OWN report, revoke. The T2
 *   invariant lives here — no report is ever attached by anyone but its owner.
 * - Guest (token only, NO session): the room payload, an attached player's
 *   report + reconstruction, and the match damage view. The damage route's
 *   session scope is deliberately superseded for rooms — recorded in
 *   SPEC-0046 §Behaviour, same commit as this file.
 *
 * Every door reads persisted data only: 0 vendor calls on any path here,
 * asserted by the route tests with a client whose every method throws.
 */
export function registerRoomRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  rooms: RoomStore,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  const roomDeps: RoomServiceDeps = {
    rooms,
    reports: deps.reports,
    cache: deps.cache,
  };

  app.post(
    "/api/rooms",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(createBodySchema, request.body, reply);
      if (body === undefined) return reply;
      const steamAccountId = request.sessionAccountId!;

      const result = await createRoom(roomDeps, steamAccountId, body.matchId);
      if (result.kind === "no-match") {
        return reply.status(404).send({
          error: {
            code: "MATCH_NOT_FOUND",
            message: "This match is not cached here — open its report first",
          },
        });
      }
      if (result.kind === "not-participant") {
        return reply.status(403).send({
          error: {
            code: "NOT_PARTICIPANT",
            message: "Only a player of this match can open its room",
          },
        });
      }
      if (result.kind === "no-report") {
        return reply.status(409).send({
          error: {
            code: "REPORT_REQUIRED",
            message:
              "Generate your report for this match before opening a room",
          },
        });
      }
      if (result.kind === "created") {
        await recordEvent(
          events,
          {
            steamAccountId,
            type: "room_created",
            payload: { matchId: body.matchId },
          },
          (message) => request.log.warn(message),
        );
      }
      return { token: result.token };
    },
  );

  app.post(
    "/api/rooms/:token/my-report",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(tokenSchema, request.params, reply);
      if (params === undefined) return reply;
      const steamAccountId = request.sessionAccountId!;

      const result = await attachOwnReport(
        roomDeps,
        params.token,
        steamAccountId,
      );
      if (result.kind === "no-room") return notFound(reply);
      if (result.kind === "no-match") {
        return reply.status(404).send({
          error: {
            code: "MATCH_NOT_FOUND",
            message: "This room's match is no longer cached here",
          },
        });
      }
      if (result.kind === "not-participant") {
        return reply.status(403).send({
          error: {
            code: "NOT_PARTICIPANT",
            message: "Only a player of this match can attach a report",
          },
        });
      }
      if (result.kind === "no-report") {
        return reply.status(409).send({
          error: {
            code: "REPORT_REQUIRED",
            message: "Generate your report for this match before attaching it",
          },
        });
      }
      await recordEvent(
        events,
        {
          steamAccountId,
          type: "room_report_attached",
          payload: { matchId: result.matchId },
        },
        (message) => request.log.warn(message),
      );
      return { attached: true };
    },
  );

  app.delete(
    "/api/rooms/:token/my-report",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(tokenSchema, request.params, reply);
      if (params === undefined) return reply;

      const result = await detachOwnReport(
        roomDeps,
        params.token,
        request.sessionAccountId!,
      );
      if (result === "no-room") return notFound(reply);
      return { attached: false };
    },
  );

  app.delete(
    "/api/rooms/:token",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(tokenSchema, request.params, reply);
      if (params === undefined) return reply;

      const result = await revokeRoom(
        roomDeps,
        params.token,
        request.sessionAccountId!,
      );
      if (result === "no-room") return notFound(reply);
      if (result === "not-creator") {
        return reply.status(403).send({
          error: {
            code: "NOT_CREATOR",
            message: "Only the room's creator can close it",
          },
        });
      }
      return { revoked: true };
    },
  );

  // ---- Guest doors: token only, no session, strictly read-only. ----

  app.get("/api/rooms/:token", async (request, reply) => {
    const params = parseOr400(tokenSchema, request.params, reply);
    if (params === undefined) return reply;

    const view = await guestRoomView(roomDeps, params.token);
    if (view === undefined) return notFound(reply);
    return view;
  });

  app.get(
    "/api/rooms/:token/reports/:steamAccountId",
    async (request, reply) => {
      const params = parseOr400(tokenAccountSchema, request.params, reply);
      if (params === undefined) return reply;
      const query = parseOr400(localeQuerySchema, request.query, reply);
      if (query === undefined) return reply;

      const report = await guestAttachedReport(
        roomDeps,
        params.token,
        params.steamAccountId,
        query.locale ?? DEFAULT_LOCALE,
      );
      // One 404 for every absence — an unattached report is ABSENT, not
      // distinguishable from a room that never existed (SPEC-0073 §Guest).
      if (report === undefined) return notFound(reply);
      return { report };
    },
  );

  app.get(
    "/api/rooms/:token/reports/:steamAccountId/reconstruction",
    async (request, reply) => {
      const params = parseOr400(tokenAccountSchema, request.params, reply);
      if (params === undefined) return reply;

      const gate = await attachedToRoom(
        roomDeps,
        params.token,
        params.steamAccountId,
      );
      if (gate === undefined || !gate.attached) return notFound(reply);
      // The attached player is the "self" of their own reconstruction — the
      // same per-owner service the match page uses (SPEC-0072), reading
      // banked data only.
      return buildReconstructionForMatch(
        deps,
        params.steamAccountId,
        gate.room.matchId,
      );
    },
  );

  app.get("/api/rooms/:token/damage", async (request, reply) => {
    const params = parseOr400(tokenSchema, request.params, reply);
    if (params === undefined) return reply;

    const room = await roomByToken(roomDeps, params.token);
    if (room === undefined) return notFound(reply);
    // The all-ten damage view (SPEC-0046) behind the room token instead of a
    // session — the recorded supersession of «session-scoped by design».
    return buildMatchDamage(
      { cache: deps.cache, replays: deps.replays },
      room.matchId,
    );
  });
}
