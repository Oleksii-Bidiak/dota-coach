import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchHealing } from "../services/healingService";
import {
  matchWindowFrom,
  matchWindowQuerySchema,
} from "./matchWindowQuery";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * The match healing view (Phase 7, 07-06). Session-scoped like every data
 * route and as cheap as `damage`: zero vendor calls by contract, reading the
 * match cache and `match_replay_derived`, answering `coverage` when either is
 * absent.
 *
 * The account in the path is checked but is NOT a filter on the response: the
 * view is all ten players, which is what the Dota client shows anybody who
 * loads the replay of a finished match. It gates WHO may ask, not WHAT is
 * returned — `damage.ts`'s own contract, copied verbatim.
 */
export function registerHealingRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/healing",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      // Parsed BEFORE the account assertion, on `effects.ts`'s own order — a
      // malformed request is refused before any work happens, session or not.
      const query = parseOr400(matchWindowQuerySchema, request.query, reply);
      if (query === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchHealing(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
        matchWindowFrom(query),
      );
    },
  );
}
