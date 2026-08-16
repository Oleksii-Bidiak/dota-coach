import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { FocusStore } from "../focuses/focusStore";
import type { ReportDeps } from "../services/deps";
import { buildMetricsTable } from "../services/metricsService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});

/**
 * The metrics table (SPEC-0071 §C). Session-scoped like every data route.
 *
 * No locale parameter on purpose: the response is numbers, ids and the focus
 * text rendered when it was CHOSEN — the aggregate and coverage sentences are
 * rendered client-side by core over the filtered visible rows.
 */
export function registerMetricsRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  focuses: FocusStore,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/metrics",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;

      const metrics = await buildMetricsTable(
        { ...deps, warn: (message) => request.log.warn(message) },
        focuses,
        params.steamAccountId,
      );
      return { metrics };
    },
  );
}
