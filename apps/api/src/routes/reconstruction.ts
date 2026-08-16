import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { recordEvent, type EventStore } from "../events/eventStore";
import type { ReportDeps } from "../services/deps";
import { buildReconstructionForMatch } from "../services/reconstructionService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * Episode reconstructions (SPEC-0072). Session-scoped like every data route;
 * zero vendor calls by contract — the service reads the match cache and the
 * two banked position sources, and absence is a `coverage` answer.
 */
export function registerReconstructionRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/reconstruction",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      const result = await buildReconstructionForMatch(
        { ...deps, warn: (message) => request.log.warn(message) },
        params.steamAccountId,
        params.matchId,
      );
      if (result.coverage === "ok") {
        await recordEvent(
          events,
          {
            steamAccountId: params.steamAccountId,
            type: "reconstruction_viewed",
            payload: {
              matchId: params.matchId,
              episodes: result.episodes.length,
            },
          },
          (message) => request.log.warn(message),
        );
      }
      return result;
    },
  );
}
