import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchDamage } from "../services/damageService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * The match damage view (SPEC-0046). Session-scoped like every data route and
 * as cheap as the reconstruction one (SPEC-0072): zero vendor calls by contract, reading the
 * match cache and `match_replay_derived`, answering `coverage` when either is
 * absent.
 *
 * The account in the path is checked but is NOT a filter on the response: the
 * view is all ten players, which is what the Dota client shows anybody who
 * loads the replay of a finished match. It gates WHO may ask, not WHAT is
 * returned. Since SPEC-0073 the same service has a second, token-scoped door
 * for room guests (`routes/rooms.ts`) — a recorded supersession, not drift.
 */
export function registerDamageRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/damage",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchDamage(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
      );
    },
  );
}
