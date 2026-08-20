import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildTeamLayer } from "../services/teamLayerService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * The match page's team layer (SPEC-0075 Phase 2). Session-scoped like the
 * damage view and with the same shape of scope: the account in the path
 * gates WHO may ask, the response is the viewer-neutral all-ten layer —
 * what any player sees loading the finished replay. 0 vendor calls by
 * contract (cache-only service).
 */
export function registerTeamLayerRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/team-layer",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildTeamLayer(
        { cache: deps.cache },
        params.matchId,
        params.steamAccountId,
      );
    },
  );
}
