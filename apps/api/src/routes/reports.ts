import type { FastifyInstance, preHandlerHookHandler } from "fastify";
import { z } from "zod";

import { assertOwnAccount } from "../auth/requireSession";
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
});

export function registerReportRoutes(
  app: FastifyInstance,
  deps: ReportDeps,
  requireSession: preHandlerHookHandler,
): void {
  app.post(
    "/api/reports",
    { preHandler: requireSession },
    async (request, reply) => {
      const body = parseOr400(bodySchema, request.body, reply);
      if (body === undefined) return reply;
      if (!assertOwnAccount(request, reply, body.steamAccountId)) return reply;

      const report = await generateReport(
        { ...deps, warn: (message) => request.log.warn(message) },
        body.steamAccountId,
        body.matchId,
        { regenerate: body.regenerate },
      );
      return { report };
    },
  );
}
