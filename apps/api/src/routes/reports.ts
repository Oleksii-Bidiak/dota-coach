import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { recordEvent, type EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import { generateReport, type ReportDeps } from "../services/reportService";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  steamAccountId: z.number().int().positive(),
  matchId: z.number().int().positive(),
  /**
   * Re-run the pipeline instead of serving the stored report. The stored one
   * is kept — both rows stay readable (SPEC-0006).
   */
  regenerate: z.boolean().optional(),
  /**
   * Language for a NEWLY generated report (SPEC-0007); the server default is
   * Ukrainian. A stored report is served as-is regardless — `regenerate`
   * switches its language.
   */
  locale: localeSchema.optional(),
});

export function registerReportRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.post(
    "/api/reports",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(bodySchema, request.body, reply);
      if (body === undefined) return reply;
      if (!assertOwnAccount(request, reply, body.steamAccountId)) return reply;

      const { report, stored } = await generateReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        body.steamAccountId,
        body.matchId,
        { regenerate: body.regenerate, locale: body.locale ?? DEFAULT_LOCALE },
      );
      await recordEvent(
        events,
        {
          steamAccountId: body.steamAccountId,
          type: "report_generated",
          payload: {
            matchId: body.matchId,
            stored,
            locale: report.locale ?? "en",
            hasFocus: report.focus !== undefined,
            narrativeSource: report.narrativeSource,
          },
        },
        (message) => request.log.warn(message),
      );
      return { report };
    },
  );
}
