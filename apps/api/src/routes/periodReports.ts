import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
import { recordEvent, type EventStore } from "../events/eventStore";
import { DEFAULT_LOCALE, localeSchema } from "../locale";
import { generatePeriodReport } from "../services/periodService";
import type { ReportDeps } from "../services/reportService";
import { parseOr400 } from "./validation";

const bodySchema = z.object({
  steamAccountId: z.number().int().positive(),
  historySize: z.number().int().min(30).max(500).default(200),
  refresh: z.boolean().default(false),
  /** Player wall-clock offset in minutes vs UTC (SPEC-0002 night split). */
  timezoneOffsetMinutes: z.number().int().min(-840).max(840).default(0),
  /** Language of every rendered string (SPEC-0007); default Ukrainian. */
  locale: localeSchema.optional(),
});

export function registerPeriodReportRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
  events: EventStore,
): void {
  app.post(
    "/api/period-reports",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(bodySchema, request.body, reply);
      if (body === undefined) return reply;
      if (!assertOwnAccount(request, reply, body.steamAccountId)) return reply;

      const report = await generatePeriodReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        { ...body, locale: body.locale ?? DEFAULT_LOCALE },
      );
      await recordEvent(
        events,
        {
          steamAccountId: body.steamAccountId,
          type: "period_report_generated",
          payload: {},
        },
        (message) => request.log.warn(message),
      );
      return { report };
    },
  );
}
