import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { serveRecentMatches } from "../services/matchListService";
import type { ReportDeps } from "../services/reportService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});
const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

export function registerPlayerRoutes(
  app: FastifyInstance,
  deps: Pick<ReportDeps, "dotaClient" | "cache">,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches",
    {
      preHandler: requireSession,
    },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      const query = parseOr400(querySchema, request.query, reply);
      if (query === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return serveRecentMatches(
        deps,
        params.steamAccountId,
        query.limit,
        (message) => request.log.warn(message),
      );
    },
  );
}
