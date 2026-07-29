import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import type { FocusStore } from "../focuses/focusStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import type { ReportDeps } from "../services/deps";
import {
  buildFocusCatalog,
  chooseFocus,
  FocusUnavailableError,
} from "../services/focusService";
import { parseOr400 } from "./validation";

const paramsSchema = z.object({
  steamAccountId: z.coerce.number().int().positive(),
});

const querySchema = z.object({
  locale: localeSchema.optional(),
});

/**
 * The request carries the metric and NOTHING else. A target from the client is
 * a target nobody measured, so the service recomputes it from stored history
 * and this schema gives the client no way to suggest one (SPEC-0017 §E).
 */
const chooseSchema = z.object({
  metricId: z.string().min(1),
});

/**
 * Focus catalog (SPEC-0017). Session-scoped like every data route: a player
 * reads and sets only their own goals. Zero vendor calls beyond the history
 * top-up the progress view already performs.
 */
export function registerFocusRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  focuses: FocusStore,
  requireSession: preHandlerHookHandler,
): void {
  app.get(
    "/api/players/:steamAccountId/focuses",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;
      const query = parseOr400(querySchema, request.query, reply);
      if (query === undefined) return reply;

      const catalog = await buildFocusCatalog(
        { ...deps, warn: (message) => request.log.warn(message) },
        focuses,
        params.steamAccountId,
        query.locale ?? DEFAULT_LOCALE,
      );
      return { catalog };
    },
  );

  app.post(
    "/api/players/:steamAccountId/focuses",
    { preHandler: requireSession },
    async (request, reply) => {
      const params = parseOr400(paramsSchema, request.params, reply);
      if (params === undefined) return reply;
      if (!assertOwnAccount(request, reply, params.steamAccountId))
        return reply;
      const query = parseOr400(querySchema, request.query, reply);
      if (query === undefined) return reply;
      const body = parseOr400(chooseSchema, request.body, reply);
      if (body === undefined) return reply;

      try {
        // `replaced` is part of the answer, not decoration: at a limit of one
        // choosing a goal silently retires the previous one, and a response
        // that did not say so would leave the client guessing what happened.
        return await chooseFocus(
          { ...deps, warn: (message) => request.log.warn(message) },
          focuses,
          params.steamAccountId,
          body.metricId,
          query.locale ?? DEFAULT_LOCALE,
        );
      } catch (error) {
        if (!(error instanceof FocusUnavailableError)) throw error;
        // The UI can be stale or edited; the server decides what is offerable.
        return reply.status(400).send({
          error: {
            code: "FOCUS_NOT_AVAILABLE",
            message: error.message,
          },
        });
      }
    },
  );
}
