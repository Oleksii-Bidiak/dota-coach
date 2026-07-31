import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { PlaybackStore } from "../corpus/playbackStore";
import { recordEvent, type EventStore } from "../events/eventStore";
import type { ReportDeps } from "../services/deps";
import { buildFreezeFramesForMatch } from "../services/freezeFrameService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * Decision freeze-frames (SPEC-0021). Session-scoped like every data route,
 * and cheaper than any of them: zero vendor calls by contract — reads the
 * match cache and `match_playback`, answers `coverage` when either is
 * absent.
 */
export function registerFreezeFrameRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  playback: PlaybackStore | undefined,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/freeze-frames",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      const result = await buildFreezeFramesForMatch(
        { cache: deps.cache, playback },
        params.steamAccountId,
        params.matchId,
      );
      if (result.coverage === "ok") {
        await recordEvent(
          events,
          {
            steamAccountId: params.steamAccountId,
            type: "freeze_frames_viewed",
            payload: { matchId: params.matchId, frames: result.frames.length },
          },
          (message) => request.log.warn(message),
        );
      }
      return result;
    },
  );
}
