import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { buildMatchRecord } from "../services/matchRecordService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
  matchId: z.coerce.number().int().positive(),
});

/**
 * «Табло» (Phase 7, D-07) — the Dota-client parity floor. Session-scoped like
 * every data route, with the same shape of scope as `damage.ts`: the account
 * in the path gates WHO may ask, the response is all ten players — what any
 * player sees loading the finished replay, never a filter on the answer.
 */
export function registerMatchRecordRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/matches/:matchId/record",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      return buildMatchRecord(
        { cache: deps.cache, replays: deps.replays },
        params.matchId,
      );
    },
  );
}
