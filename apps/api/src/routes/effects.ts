import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchEffects } from "../services/effectsService";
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
 * The match effects view (Phase 7, 07-06) — declared-vs-actual control
 * durations, hero→hero, for both teams. Session-scoped like every data
 * route and as cheap as `mitigation`: zero vendor calls by contract, reading
 * the match cache and `match_replay_derived`, answering `coverage` when
 * either is absent.
 *
 * The account in the path is checked but is NOT a filter on the response:
 * the view is all ten players, which is what the Dota client shows anybody
 * who loads the replay of a finished match — `damage.ts`'s own contract,
 * copied verbatim. `params.steamAccountId` also reaches `buildMatchEffects`
 * as the viewer id (07.1-06.2 Task 2) — it marks `roster`'s `isViewer` entry
 * for the client's hero selector's default, and still never narrows the
 * response.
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
      // Parsed BEFORE the account assertion, on `players.ts`'s own order —
      // a malformed request is refused before any work happens, session or
      // not.
      const query = parseOr400(matchWindowQuerySchema, request.query, reply);
      if (query === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchEffects(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
        params.steamAccountId,
        matchWindowFrom(query),
      );
    },
  );
}
