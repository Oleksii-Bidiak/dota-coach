import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchEffects } from "../services/effectsService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * The match effects view (Phase 7, 07-06) — declared-vs-actual control
 * durations, hero→hero, for both teams. Session-scoped like every data
 * route and as cheap as `mitigation`: zero vendor calls by contract, reading
 * the match cache and `match_replay_derived`, answering `coverage` when
 * either is absent.
 *
 * The account in the path is checked but is NOT a filter on the response:
 * the view is all ten players, which is what the Dota client shows anybody
 * who loads the replay of a finished match — `damage.ts`'s own contract,
 * copied verbatim.
 */
export function registerEffectsRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/effects",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchEffects(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
      );
    },
  );
}
