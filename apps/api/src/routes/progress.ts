import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { recordEvent, type EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import type { ReportDeps } from "../services/deps";
import { generateProgressReport } from "../services/progressService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});

const querySchema = z.object({
  /** Language of the rendered progress texts (SPEC-0007); default Ukrainian. */
  locale: localeSchema.optional(),
});

/**
 * Progress view (SPEC-0006): focus follow-through + stat deltas. Session-scoped
 * like every data route — a session reads only its own account.
 */
export function registerProgressRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.get(
    "/api/players/:steamAccountId/progress",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;
      const query = parseOr400(querySchema, request.query, reply);
      if (query === undefined) return reply;

      const progress = await generateProgressReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        params.steamAccountId,
        query.locale ?? DEFAULT_LOCALE,
      );
      await recordEvent(
        events,
        {
          steamAccountId: params.steamAccountId,
          type: "progress_viewed",
          payload: {},
        },
        (message) => request.log.warn(message),
      );
      return { progress };
    },
  );
}
