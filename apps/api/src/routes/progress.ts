import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { ReportDeps } from "../services/deps";
import { generateProgressReport } from "../services/progressService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});

/**
 * Progress view (SPEC-0006): focus follow-through + stat deltas. Session-scoped
 * like every data route — a session reads only its own account.
 */
export function registerProgressRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/progress",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      const progress = await generateProgressReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        params.steamAccountId,
      );
      return { progress };
    },
  );
}
